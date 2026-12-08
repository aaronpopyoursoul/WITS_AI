package com.company.insurance.policy.mapper;

import com.company.insurance.policy.entity.DTPOL001Entity;
import java.util.List;
import org.apache.ibatis.annotations.Mapper;

@Mapper
public interface DTPOL001Mapper {

    DTPOL001Entity selectByPolicyNo(String policyNo);

    List<DTPOL001Entity> selectAll();
}
