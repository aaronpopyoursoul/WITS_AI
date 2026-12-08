package com.company.insurance.policy.mapper;

import com.company.insurance.policy.entity.DTCLS001Entity;
import java.util.List;
import org.apache.ibatis.annotations.Mapper;

@Mapper
public interface DTCLS001Mapper {

    List<DTCLS001Entity> selectByPolicyNo(String policyNo);

    List<DTCLS001Entity> selectAll();
}
